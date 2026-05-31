import React from 'react';
import { Card } from 'react-bootstrap';
import { Draggable } from 'react-beautiful-dnd';

const CandidateCard = ({ candidate, index, onClick }) => (
    <Draggable key={candidate.id} draggableId={candidate.id} index={index}>
        {(provided) => (
            <Card
                className="mb-2"
                ref={provided.innerRef}
                {...provided.draggableProps}
                {...provided.dragHandleProps}
                onClick={() => onClick(candidate)}
                data-testid="position-details-candidate-card"
                data-candidate-id={candidate.id}
                data-candidate-name={candidate.name}
                data-application-id={candidate.applicationId}
            >
                <Card.Body>
                    <Card.Title data-testid="position-details-candidate-card-name">
                        {candidate.name}
                    </Card.Title>
                    <div data-testid="position-details-candidate-card-rating">
                        {Array.from({ length: candidate.rating }).map((_, i) => (
                            <span key={i} role="img" aria-label="rating">🟢</span>
                        ))}
                    </div>
                </Card.Body>
            </Card>
        )}
    </Draggable>
);

export default CandidateCard;
