import React from 'react';
import { Col, Card } from 'react-bootstrap';
import { Droppable } from 'react-beautiful-dnd';
import CandidateCard from './CandidateCard';

const StageColumn = ({ stage, index, onCardClick }) => (
    <Col
        md={3}
        data-testid="position-details-stage-column"
        data-stage-title={stage.title}
        data-stage-id={stage.id}
        data-stage-index={index}
    >
        <Droppable droppableId={`${index}`}>
            {(provided) => (
                <Card className="mb-4" ref={provided.innerRef} {...provided.droppableProps}>
                    <Card.Header
                        className="text-center"
                        data-testid="position-details-stage-column-title"
                    >
                        {stage.title}
                    </Card.Header>
                    <Card.Body data-testid="position-details-stage-column-body">
                        {stage.candidates.map((candidate, idx) => (
                            <CandidateCard
                                key={candidate.id}
                                candidate={candidate}
                                index={idx}
                                onClick={onCardClick}
                            />
                        ))}
                        {provided.placeholder}
                    </Card.Body>
                </Card>
            )}
        </Droppable>
    </Col>
);

export default StageColumn;
